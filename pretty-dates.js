/*
* Pretty Dates JS
* Lightweight library to turn dates into human-readable formats
* (last update: 2026-03-04)
* By Marc Robledo https://www.marcrobledo.com
* Documentation and sourcecode: https://www.marcrobledo.com/pretty-dates-js
*
* License:
*
* MIT License
* 
* Copyright (c) 2015-2026 Marc Robledo
* 
* Permission is hereby granted, free of charge, to any person obtaining a copy
* of this software and associated documentation files (the "Software"), to deal
* in the Software without restriction, including without limitation the rights
* to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
* copies of the Software, and to permit persons to whom the Software is
* furnished to do so, subject to the following conditions:
* 
* The above copyright notice and this permission notice shall be included in all
* copies or substantial portions of the Software.
* 
* THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
* IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
* FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
* AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
* LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
* OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
* SOFTWARE.
*/

const PrettyDates=(function(){
	/* localization */
	const LOCALE=Object.freeze({
		en_US:[
			/* seconds */ ['A moment ago', 'A moment ago', 'A moment ago', 'Now', 'In a moment'],
			/* minutes */ ['A minute ago', 'A minute ago', '%d minutes ago', 'In a minute', 'In %d minutes'],
			/* hours */ ['An hour ago', 'An hour ago', '%d hours ago', 'In an hour', 'In %d hours'],
			/* days */ ['Today', 'Yesterday', '%d days ago', 'Tomorrow', 'In %d days'],
			/* weeks */ ['This week', 'Last week', '%d weeks ago', 'Next week', 'In %d weeks'],
			/* months */ ['This month', 'Last month', '%d months ago', 'Next month', 'In %d months'],
			/* years */ ['This year', 'Last year', '%d years ago', 'Next year', 'In %d years']
		],
		es_ES:[
			/* seconds */ ['Hace un momento', 'Hace un momento', 'Hace un momento', 'Ahora', 'En un momento'],
			/* minutes */ ['Hace un minuto', 'Hace un minuto', 'Hace %d minutos', 'En un minuto', 'En %d minutos'],
			/* hours */ ['Hace una hora', 'Hace una hora', 'Hace %d horas', 'En una hora', 'En %d días'],
			/* days */ ['Today', 'Ayer', 'Hace %d días', 'Mañana', 'In %d days'],
			/* weeks */ ['This week', 'La semana pasada', 'Hace %d semanas', 'La próxima semana', 'En %d semanas'],
			/* months */ ['This month', 'El mes pasado', 'Hace %d meses', 'El próximo mes', 'En %d meses'],
			/* years */ ['This year', 'El año pasado', 'Hace %d años', 'El próximo año', 'En %d años']
		],
		ca_ES:[
			/* seconds */ ['Ara mateix', 'Ara mateix', 'Ara mateix', 'Ara', 'En un moment'],
			/* minutes */ ['Fa un minut', 'Fa un minut', 'Fa %d minuts', 'En un minut', 'En %d minuts'],
			/* hours */ ['Fa una hora', 'Fa una hora', 'Fa %d hores', 'En una hora', 'En %d hores'],
			/* days */ ['Avui', 'Ahira', 'Fa %d dies', 'Demà', 'En %d dies'],
			/* weeks */ ['Aquesta setmana', 'La setmana passada', 'Fa %d setmanes', 'La propera setmana', 'En %d setmanes'],
			/* months */ ['Aquest mes', 'El mes passat', 'Fa %d mesos', 'El proper mes', 'En %d mesos'],
			/* years */ ['Aquest any', 'L\'any passat', 'Fa %d anys', 'El proper any', 'En %d anys']
		]
	});
	let currentLanguage=LOCALE.en_US;
	const _setLanguage=function(language){
		if((language===null || language==='auto' || language===true || language==1) && navigator.languages && Array.isArray(navigator.languages) && navigator.languages.length){
			//guess language from navigator
			const foundLanguage=navigator.languages.find((navigatorLang) => navigatorLang.replace('-', '_') in LOCALE);
			if(foundLanguage)
				currentLanguage=LOCALE[foundLanguage.replace('-', '_')];
			
		}else if(typeof language==='string'){
			language=language.replace('-', '_').trim();
			if(LOCALE[language]){
				currentLanguage=LOCALE[language];
			}else if(/^[a-z]{2}_[A-Z]{2}$/.test(language)){
				language=language.substring(0,2);
				if(LOCALE[language])
					currentLanguage=LOCALE[language];
			}
		}
		return currentLanguage;
	}


	/* server time */
	let _currentServerTime=null;
	const _setServerTime=function(serverTime){
		_currentServerTime=_sanitizeTimestamp(serverTime);
		return _currentServerTime;
	}


	/* active elements */
	const _activeElements=[];
	const _addActiveElement=function(elem, autoRefresh){
		const isActiveAlready=_activeElements.find((activeElem) => activeElem.elem === elem);
		if(isActiveAlready){
			isActiveAlready.autoRefresh=!!autoRefresh;
		}else{
			_activeElements.push({elem, autoRefresh: !!autoRefresh});
		}
		if(autoRefresh)
			_refreshElement(elem);
	};



	const _sanitizeTimestamp=function(param){
		if(typeof param==='number'){
			//param=param.toString();
			if(param<=-3e10) //guessed milliseconds
				return Math.round(param / 1000);

			return Math.floor(param);
		}

		if(typeof param!=='string')
			throw new TypeError('Pretty Dates JS error: invalid datetime parameter: '+param);

		param=param.replace(/[^\d:TZ \-\+]/g, '').replace(/ +/g, ' ').trim();



		if(/^\d+$/.test(param))
			return _sanitizeTimestamp(parseInt(param));

		const datetime=Date.parse(param);
		if(typeof datetime!=='number')
			throw new TypeError('Pretty Dates JS error: invalid datetime format: '+param);

		return Math.floor(datetime / 1000);
	};




	/* refresh */
	let _refreshInterval=null;
	const _DIFFERENCES=[
		1, //SECOND
		60,//MINUTES: seconds * 60
		3600,//HOURS: minutes * 60
		86400,//DAYS: hours * 24
		604800,//WEEKS: days * 7
		2629800,//MONTHS: days * 30.4375
		31557600 //YEARS: days * 365.25
	];
	const _refreshOne=function(elem){
		const elemDatetime=elem.getAttribute('data-datetime');
		if(!elemDatetime)
			return false;

		let difference=_currentServerTime-_sanitizeTimestamp(elemDatetime);

		let past=false;
		if(difference<0){
			difference=Math.abs(difference);
			past=true;
		}

		for(let i=0; i<_DIFFERENCES.length; i++){
			if(difference<_DIFFERENCES[i+1] || i===_DIFFERENCES.length-1){
				var amount=Math.floor(difference/_DIFFERENCES[i]);
				var pos;

				if(amount===0){
					pos=0;
				}else if(past){
					if(amount===1)
						pos=3;
					else
						pos=4;
				}else{
					if(amount===1)
						pos=1;
					else
						pos=2;
				}
				elem.innerHTML=currentLanguage[i][pos].replace('%d', amount);
				return true;
			}
		}
		return false;
	}
	const _refreshAll=function(onlyAutoRefresh){
		_activeElements.forEach((activeElem) => {
			if(!onlyAutoRefresh || activeElem.autoRefresh)
				_refreshOne(activeElem.elem);
		});
	};



	return {
		setLanguage:function(langCode){
			const oldCurrentLanguage=currentLanguage;
			const newCurrentLanguage=_setLanguage(langCode);
			if(oldCurrentLanguage!==newCurrentLanguage)
				_refreshAll(false);
			return currentLanguage;
		},
		setServertime:_setServerTime,

		on:function(elems, autoRefresh){
			/* shorthands */
			if(!elems || elems==='all')
				elems='*[data-datetime]';


			/* if not server time was set yet, guess from client */
			if(!_currentServerTime)
				_setServerTime(Date.now() / 1000);

			
			if(typeof elems === 'string')
				elems=[elems];

			const elementsToAdd=[];
			if(Array.isArray(elems) && elems.length){
				elems.forEach((elem) => {
					if(elem instanceof HTMLElement){
						elementsToAdd.push(elem);
					}else if(typeof elem === 'string'){
						elem=elem.trim();
						if(/^#[0-9a-zA-Z_\-]+$/.test(elem)){
							const foundElem=document.getElementById(elem.replace('#',''));
							if(foundElem)
								elementsToAdd.push(foundElem);
						}else{
							elementsToAdd.push(...document.body.querySelectorAll(elem));
						}
					}
				});
			}

			/* add to active elements */
			elementsToAdd.forEach((elem) => {
				_addActiveElement(elem, !!autoRefresh);
				_refreshOne(elem);
			});

			/* enable auto refresh interval */
			if(!_refreshInterval && autoRefresh){
				_refreshInterval=window.setInterval(function(){
					_currentServerTime+=60;
					_refreshAll(true);
				}, 1000 * 60);
			}
		},
		refresh:function(){
			_refreshAll(false);
		}
	}
}());